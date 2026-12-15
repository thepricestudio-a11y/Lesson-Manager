import os
import gocardless_pro
from supabase import create_client, Client

# 1. Initialize connections using environment variables / GitHub secrets
gc_client = gocardless_pro.Client(
    access_token=os.environ["GOCARDLESS_TOKEN"],
    environment="live",  # change to "sandbox" if testing
)
supabase: Client = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_KEY"],
)

TEACHER_EMAIL = os.environ.get("TEACHER_EMAIL", "thepricestudio@gmail.com").strip().lower()


def resolve_teacher_id(client: Client, email: str) -> str:
    resp = (
        client.table("teachers")
        .select("id, email, is_active")
        .eq("email", email)
        .eq("is_active", True)
        .limit(1)
        .execute()
    )
    if not resp.data:
        raise RuntimeError(f"No active teacher found in public.teachers for email: {email}")
    return resp.data[0]["id"]


TEACHER_ID = resolve_teacher_id(supabase, TEACHER_EMAIL)
print(f"Resolved teacher_id {TEACHER_ID} for {TEACHER_EMAIL}")

# ==========================================
# STEP 1: SYNC CUSTOMERS (The Top Level)
# ==========================================
AUTO_INSERT_NEW_CUSTOMERS = False  # Set to True only if you want GC to create brand-new customers

customers = gc_client.customers.all()
sb_customers_response = (
    supabase.table("customers")
    .select("id, email, gocardless_id, given_name, family_name, teacher_id")
    .eq("teacher_id", TEACHER_ID)
    .execute()
)
sb_customers = sb_customers_response.data

gc_id_to_sb_id = {
    c["gocardless_id"].strip(): c["id"]
    for c in sb_customers if c.get("gocardless_id")
}
email_to_sb_id = {
    c["email"].strip().lower(): c["id"]
    for c in sb_customers if c.get("email")
}

name_counts = {}
name_to_sb_id = {}
for c in sb_customers:
    if not c.get("gocardless_id") and c.get("given_name") and c.get("family_name"):
        full_name = f"{c['given_name'].strip().lower()} {c['family_name'].strip().lower()}"
        name_counts[full_name] = name_counts.get(full_name, 0) + 1
        name_to_sb_id[full_name] = c["id"]

unique_name_to_sb_id = {k: v for k, v in name_to_sb_id.items() if name_counts[k] == 1}

customers_to_update = {}
customers_to_insert = []
unmatched_gc_customers = []

ignored_emails = ["claireuphill@me.com"]

for c in customers:
    gc_email = c.email.strip().lower() if c.email else ""
    gc_full_name = f"{(c.given_name or '').strip().lower()} {(c.family_name or '').strip().lower()}".strip()

    if gc_email in ignored_emails:
        continue

    if c.id in gc_id_to_sb_id:
        sb_id = gc_id_to_sb_id[c.id]
    elif gc_email in email_to_sb_id:
        sb_id = email_to_sb_id[gc_email]
    elif gc_full_name in unique_name_to_sb_id:
        sb_id = unique_name_to_sb_id[gc_full_name]
        print(f"Matched by name: {c.given_name} {c.family_name} (GC ID: {c.id})")
    else:
        sb_id = None

    if sb_id:
        record = {"id": sb_id, "gocardless_id": c.id, "teacher_id": TEACHER_ID}
        if c.phone_number:
            record["phone_number"] = c.phone_number
        if c.company_name:
            record["company_name"] = c.company_name
        customers_to_update[sb_id] = record
    elif AUTO_INSERT_NEW_CUSTOMERS:
        customers_to_insert.append({
            "gocardless_id": c.id,
            "email": c.email.strip() if c.email else None,
            "given_name": c.given_name,
            "family_name": c.family_name,
            "company_name": c.company_name,
            "phone_number": c.phone_number,
            "teacher_id": TEACHER_ID,
        })
    else:
        unmatched_gc_customers.append(f"{c.given_name} {c.family_name} ({c.email}) - {c.id}")

update_list = list(customers_to_update.values())

if update_list:
    supabase.table("customers").upsert(update_list).execute()
    print(f"Successfully updated {len(update_list)} existing customers.")

if customers_to_insert:
    supabase.table("customers").insert(customers_to_insert).execute()
    print(f"Successfully inserted {len(customers_to_insert)} new customers.")

if unmatched_gc_customers:
    print(f"WARNING: {len(unmatched_gc_customers)} GoCardless customers not matched (not inserted):")
    for u in unmatched_gc_customers:
        print(f"  - {u}")

# ==========================================
# STEP 2: SYNC MANDATES (Children of Customers)
# ==========================================
mandates = gc_client.mandates.all()

updated_sb_customers = (
    supabase.table("customers")
    .select("id, gocardless_id")
    .eq("teacher_id", TEACHER_ID)
    .execute()
    .data
)
gc_id_to_uuid = {
    c["gocardless_id"].strip(): c["id"]
    for c in updated_sb_customers if c.get("gocardless_id")
}

mandate_to_sb_customer = {}
mandates_to_upsert = []
skipped_mandates = 0
for m in mandates:
    gc_customer_id = getattr(m.links, "customer", None) if getattr(m, "links", None) else None
    sb_customer_uuid = gc_id_to_uuid.get(gc_customer_id.strip()) if gc_customer_id else None
    if not sb_customer_uuid:
        skipped_mandates += 1
        continue

    mandate_to_sb_customer[m.id] = sb_customer_uuid
    mandates_to_upsert.append({
        "id": m.id,
        "created_at": m.created_at,
        "reference": m.reference,
        "status": m.status,
        "customer": sb_customer_uuid,
        "teacher_id": TEACHER_ID,
    })

if mandates_to_upsert:
    supabase.table("mandates").upsert(mandates_to_upsert).execute()
    print(f"Successfully synced {len(mandates_to_upsert)} mandates (skipped {skipped_mandates} unmatched).")
elif skipped_mandates:
    print(f"Skipped {skipped_mandates} unmatched mandates.")

# ==========================================
# STEP 3: SYNC PAYMENTS (Children of Mandates)
# ==========================================
payments = gc_client.payments.all(
    params={
        "charge_date[gte]": "2026-08-01",
    }
)

records_to_insert = []
skipped_payments = 0
for p in payments:
    mandate_id = getattr(p.links, "mandate", None) if getattr(p, "links", None) else None
    if not mandate_id or mandate_id not in mandate_to_sb_customer:
        skipped_payments += 1
        continue
    records_to_insert.append({
        "id": p.id,
        "created_at": p.created_at,
        "charge_date": p.charge_date,
        "amount": p.amount / 100.0,
        "description": p.description,
        "currency": p.currency,
        "status": p.status,
        "amount_refunded": (p.amount_refunded / 100.0) if p.amount_refunded else 0,
        "transaction_fee": None,
        "payout_date": None,
        "mandate": mandate_id,
        "customer": mandate_to_sb_customer.get(mandate_id),
        "teacher_id": TEACHER_ID,
    })

if records_to_insert:
    supabase.table("payments").upsert(records_to_insert).execute()
    print(f"Successfully synced {len(records_to_insert)} payments (skipped {skipped_payments} unmatched).")
elif skipped_payments:
    print(f"Skipped {skipped_payments} unmatched payments.")

# ==========================================
# STEP 4: PROCESS NIGHTLY PAYG LESSONS
# ==========================================
print("Starting PAYG sweep...")

unprocessed_payg = (
    supabase.table("lessons")
    .select("id, pupil_id, lesson_fee")
    .eq("teacher_id", TEACHER_ID)
    .eq("payg", True)
    .is_("payg_status", "null")
    .execute()
    .data
)

if unprocessed_payg:
    pupils = (
        supabase.table("pupils")
        .select("pupil_id, customer")
        .eq("teacher_id", TEACHER_ID)
        .execute()
        .data
    )
    pupil_to_customer = {p["pupil_id"]: p["customer"] for p in pupils if p.get("customer")}

    active_mandates = (
        supabase.table("mandates")
        .select("id, customer")
        .eq("teacher_id", TEACHER_ID)
        .eq("status", "active")
        .execute()
        .data
    )
    customer_to_mandate = {m["customer"]: m["id"] for m in active_mandates if m.get("customer")}

    for lesson in unprocessed_payg:
        customer_uuid = pupil_to_customer.get(lesson["pupil_id"])

        if not customer_uuid:
            print(f"Skipped Lesson {lesson['id']}: Pupil has no associated customer account.")
            supabase.table("lessons").update({
                "payg_status": "Error: No Customer Assigned",
            }).eq("id", lesson["id"]).eq("teacher_id", TEACHER_ID).execute()
            continue

        gc_mandate_id = customer_to_mandate.get(customer_uuid)
        fee = lesson.get("lesson_fee")

        if gc_mandate_id and fee and float(fee) > 0:
            try:
                payment = gc_client.payments.create(
                    params={
                        "amount": int(float(fee) * 100),
                        "currency": "GBP",
                        "links": {"mandate": gc_mandate_id},
                        "description": "Lesson PAYG Charge",
                        "metadata": {"lesson_id": str(lesson["id"])},
                    },
                    headers={
                        "Idempotency-Key": f"lesson-payg-{lesson['id']}",
                    },
                )

                supabase.table("lessons").update({
                    "payg_status": "Requested",
                    "payg_id": payment.id,
                }).eq("id", lesson["id"]).eq("teacher_id", TEACHER_ID).execute()

                print(f"Success: Charged £{fee} for Lesson {lesson['id']} (Payment ID: {payment.id})")

            except Exception as e:
                error_msg = str(e)[:250]
                supabase.table("lessons").update({
                    "payg_status": f"Error: {error_msg}",
                }).eq("id", lesson["id"]).eq("teacher_id", TEACHER_ID).execute()
                print(f"Failed to process PAYG for lesson {lesson['id']}: {e}")
        else:
            print(f"Skipped Lesson {lesson['id']}: Missing active mandate or zero fee.")
            supabase.table("lessons").update({
                "payg_status": "Error: Missing mandate or zero fee",
            }).eq("id", lesson["id"]).eq("teacher_id", TEACHER_ID).execute()
else:
    print("No new PAYG lessons to process.")
