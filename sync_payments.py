import os
import sys
from datetime import datetime, timezone
import gocardless_pro
from supabase import create_client, Client

AUTO_INSERT_NEW_CUSTOMERS = False  # Set to True only if you want GC to create brand-new customers
PAYMENT_SYNC_START_DATE = os.environ.get("GC_PAYMENT_SYNC_START_DATE", "2026-08-01")
FALLBACK_TEACHER_EMAIL = os.environ.get("TEACHER_EMAIL", "thepricestudio@gmail.com").strip().lower()
LEGACY_IGNORED_EMAILS_BY_TEACHER = {
    "thepricestudio@gmail.com": {"claireuphill@me.com"},
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def update_integration_sync_status(
    supabase: Client,
    integration_id: str | None,
    status: str,
    error_message: str | None = None,
) -> None:
    if not integration_id:
        return
    try:
        supabase.table("teacher_integrations").update({
            "last_sync_at": utc_now_iso(),
            "last_sync_status": status,
            "last_sync_error": (error_message[:400] if error_message else None),
            "updated_at": utc_now_iso(),
        }).eq("id", integration_id).execute()
    except Exception as exc:
        print(f"WARNING: Could not update teacher_integrations status for {integration_id}: {exc}")


def collect_sync_jobs(supabase: Client) -> list[dict]:
    teachers_resp = (
        supabase.table("teachers")
        .select("id, email, display_name, is_active")
        .eq("is_active", True)
        .execute()
    )
    active_teachers = teachers_resp.data or []
    teachers_by_id = {t["id"]: t for t in active_teachers}
    teachers_by_email = {
        (t.get("email") or "").strip().lower(): t
        for t in active_teachers
        if t.get("email")
    }

    integrations_resp = (
        supabase.table("teacher_integrations")
        .select("id, teacher_id, access_token, environment")
        .eq("provider", "gocardless")
        .execute()
    )
    integrations = integrations_resp.data or []

    jobs: list[dict] = []
    seen_teacher_ids: set[str] = set()

    for integ in integrations:
        teacher_id = integ.get("teacher_id")
        teacher = teachers_by_id.get(teacher_id)
        token = (integ.get("access_token") or "").strip()
        if not teacher or not token:
            continue
        seen_teacher_ids.add(teacher_id)
        jobs.append({
            "teacher_id": teacher_id,
            "teacher_email": (teacher.get("email") or "").strip().lower(),
            "access_token": token,
            "environment": "sandbox" if integ.get("environment") == "sandbox" else "live",
            "integration_id": integ.get("id"),
            "source": "teacher_integrations",
        })

    # Graceful fallback for legacy single-teacher GitHub Secret so Joanna's sync never misses a beat
    legacy_token = (os.environ.get("GOCARDLESS_TOKEN") or "").strip()
    if legacy_token and FALLBACK_TEACHER_EMAIL in teachers_by_email:
        fallback_teacher = teachers_by_email[FALLBACK_TEACHER_EMAIL]
        if fallback_teacher["id"] not in seen_teacher_ids:
            jobs.append({
                "teacher_id": fallback_teacher["id"],
                "teacher_email": FALLBACK_TEACHER_EMAIL,
                "access_token": legacy_token,
                "environment": "live",
                "integration_id": None,
                "source": "legacy_env_secret",
            })

    return jobs


def sync_teacher(supabase: Client, job: dict) -> None:
    teacher_id = job["teacher_id"]
    teacher_email = job["teacher_email"]
    environment = job["environment"]
    ignored_emails = LEGACY_IGNORED_EMAILS_BY_TEACHER.get(teacher_email, set())

    print(f"\n=== Syncing teacher {teacher_id} ({job['source']}, env={environment}) ===")

    gc_client = gocardless_pro.Client(
        access_token=job["access_token"],
        environment=environment,
    )

    # ==========================================
    # STEP 1: SYNC CUSTOMERS (The Top Level)
    # ==========================================
    customers = gc_client.customers.all()
    sb_customers = (
        supabase.table("customers")
        .select("id, email, gocardless_id, given_name, family_name, teacher_id")
        .eq("teacher_id", teacher_id)
        .execute()
        .data
        or []
    )

    gc_id_to_sb_id = {
        c["gocardless_id"].strip(): c["id"]
        for c in sb_customers
        if c.get("gocardless_id")
    }
    email_to_sb_id = {
        c["email"].strip().lower(): c["id"]
        for c in sb_customers
        if c.get("email")
    }

    name_counts: dict[str, int] = {}
    name_to_sb_id: dict[str, str] = {}
    for c in sb_customers:
        if not c.get("gocardless_id") and c.get("given_name") and c.get("family_name"):
            full_name = f"{c['given_name'].strip().lower()} {c['family_name'].strip().lower()}"
            name_counts[full_name] = name_counts.get(full_name, 0) + 1
            name_to_sb_id[full_name] = c["id"]

    unique_name_to_sb_id = {k: v for k, v in name_to_sb_id.items() if name_counts[k] == 1}

    customers_to_update: dict[str, dict] = {}
    customers_to_insert: list[dict] = []
    unmatched_gc_customers: list[str] = []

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
            record = {"id": sb_id, "gocardless_id": c.id, "teacher_id": teacher_id}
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
                "teacher_id": teacher_id,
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
        print(f"WARNING: {len(unmatched_gc_customers)} GoCardless customers not matched (not inserted).")

    # ==========================================
    # STEP 2: SYNC MANDATES (Children of Customers)
    # ==========================================
    mandates = gc_client.mandates.all()

    updated_sb_customers = (
        supabase.table("customers")
        .select("id, gocardless_id")
        .eq("teacher_id", teacher_id)
        .execute()
        .data
        or []
    )
    gc_id_to_uuid = {
        c["gocardless_id"].strip(): c["id"]
        for c in updated_sb_customers
        if c.get("gocardless_id")
    }

    mandate_to_sb_customer: dict[str, str] = {}
    mandates_to_upsert: list[dict] = []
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
            "teacher_id": teacher_id,
        })

    if mandates_to_upsert:
        supabase.table("mandates").upsert(mandates_to_upsert).execute()
        print(f"Successfully synced {len(mandates_to_upsert)} mandates (skipped {skipped_mandates} unmatched).")
    elif skipped_mandates:
        print(f"Skipped {skipped_mandates} unmatched mandates.")

    # ==========================================
    # STEP 3: SYNC PAYMENTS (Children of Mandates)
    # Note: Only GoCardless PM... IDs are upserted; manual MAN_... payments are untouched.
    # ==========================================
    payments = gc_client.payments.all(
        params={
            "charge_date[gte]": PAYMENT_SYNC_START_DATE,
        }
    )

    records_to_insert: list[dict] = []
    skipped_payments = 0
    for p in payments:
        mandate_id = getattr(p.links, "mandate", None) if getattr(p, "links", None) else None
        if not mandate_id or mandate_id not in mandate_to_sb_customer:
            skipped_payments += 1
            continue
        sb_customer_uuid = mandate_to_sb_customer.get(mandate_id)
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
            "customer": sb_customer_uuid,
            "customer_id": sb_customer_uuid,
            "payment_method": "gocardless",
            "teacher_id": teacher_id,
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
        .select("id, pupil_id, lesson_fee, charge_description")
        .eq("teacher_id", teacher_id)
        .eq("payg", True)
        .is_("payg_status", "null")
        .execute()
        .data
        or []
    )

    if unprocessed_payg:
        pupils = (
            supabase.table("pupils")
            .select("pupil_id, customer")
            .eq("teacher_id", teacher_id)
            .execute()
            .data
            or []
        )
        pupil_to_customer = {p["pupil_id"]: p["customer"] for p in pupils if p.get("customer")}

        active_mandates = (
            supabase.table("mandates")
            .select("id, customer")
            .eq("teacher_id", teacher_id)
            .eq("status", "active")
            .execute()
            .data
            or []
        )
        customer_to_mandate = {m["customer"]: m["id"] for m in active_mandates if m.get("customer")}

        for lesson in unprocessed_payg:
            customer_uuid = pupil_to_customer.get(lesson["pupil_id"])

            if not customer_uuid:
                print(f"Skipped Lesson {lesson['id']}: Pupil has no associated customer account.")
                supabase.table("lessons").update({
                    "payg_status": "Error: No Customer Assigned",
                }).eq("id", lesson["id"]).eq("teacher_id", teacher_id).execute()
                continue

            gc_mandate_id = customer_to_mandate.get(customer_uuid)
            fee = lesson.get("lesson_fee")

            if gc_mandate_id and fee and float(fee) > 0:
                try:
                    raw_desc = (lesson.get("charge_description") or "").strip()
                    gc_description = (raw_desc or "Lesson PAYG Charge")[:100]
                    payment = gc_client.payments.create(
                        params={
                            "amount": int(round(float(fee) * 100)),
                            "currency": "GBP",
                            "links": {"mandate": gc_mandate_id},
                            "description": gc_description,
                            "metadata": {"lesson_id": str(lesson["id"])},
                        },
                        headers={
                            "Idempotency-Key": f"lesson-payg-{lesson['id']}",
                        },
                    )

                    supabase.table("lessons").update({
                        "payg_status": "Requested",
                        "payg_id": payment.id,
                    }).eq("id", lesson["id"]).eq("teacher_id", teacher_id).execute()

                    print(f"Success: Charged £{fee} for Lesson {lesson['id']} (Payment ID: {payment.id})")

                except Exception as e:
                    error_msg = str(e)[:250]
                    supabase.table("lessons").update({
                        "payg_status": f"Error: {error_msg}",
                    }).eq("id", lesson["id"]).eq("teacher_id", teacher_id).execute()
                    print(f"Failed to process PAYG for lesson {lesson['id']}: {e}")
            else:
                print(f"Skipped Lesson {lesson['id']}: Missing active mandate or zero fee.")
                supabase.table("lessons").update({
                    "payg_status": "Error: Missing mandate or zero fee",
                }).eq("id", lesson["id"]).eq("teacher_id", teacher_id).execute()
    else:
        print("No new PAYG lessons to process.")


def main() -> int:
    supabase: Client = create_client(
        os.environ["SUPABASE_URL"],
        os.environ["SUPABASE_KEY"],
    )

    jobs = collect_sync_jobs(supabase)
    if not jobs:
        print("No active teachers with GoCardless integrations configured. Nothing to sync.")
        return 0

    print(f"Found {len(jobs)} GoCardless sync job(s).")
    succeeded = 0
    failed = 0

    for job in jobs:
        try:
            sync_teacher(supabase, job)
            update_integration_sync_status(supabase, job["integration_id"], "ok", None)
            succeeded += 1
        except Exception as exc:
            failed += 1
            print(f"ERROR syncing teacher {job['teacher_id']}: {exc}")
            update_integration_sync_status(supabase, job["integration_id"], "error", str(exc))

    print(f"\nNightly sync finished: {succeeded} succeeded, {failed} failed.")
    return 1 if failed > 0 else 0


if __name__ == "__main__":
    sys.exit(main())
