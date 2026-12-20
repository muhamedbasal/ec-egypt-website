# EC Egypt — RFQ Storage Recovery & Failed-Email Resend Runbook

This runbook documents how to inspect persisted RFQ records and re-send email notifications if `PHP mail()` ever fails on Hostinger.

## Storage Locations (Non-Public)
`api/rfq.php` writes atomically (`flock(LOCK_EX)`) before returning HTTP `200`:
1. Preferred outside-webroot path (if `open_basedir` permits): `../ec_rfq_private/`
2. Fallback `.htaccess`-protected path (`403 Forbidden` over HTTP): `api/_storage/`

Key files inside the storage directory (all `0600`):
- `rfq-YYYY-MM.jsonl` — Full persisted RFQ records (retained 180 days).
- `mail-status.jsonl` — Delivery log (`mail_sent: true/false`) per `reference_id`.
- `mail-retry-queue.jsonl` — Pending failed email payloads queued automatically whenever `mail()` returns `false`.

## CLI Recovery Commands (Hostinger SSH / Terminal Only)
`tools/rfq-resend-failed.php` is strictly blocked over HTTP (`.htaccess` `403` + `PHP_SAPI !== 'cli'` `403` guard). Run via SSH on Hostinger:

```bash
# 1. List all stored RFQs and their mail delivery status
php tools/rfq-resend-failed.php --list

# 2. Export a specific RFQ (or all) to JSON stdout for manual recovery
php tools/rfq-resend-failed.php --export EC-20261221-XXXXXX
php tools/rfq-resend-failed.php --export all > rfq-backup.json

# 3. Preview pending failed-email retries without sending
php tools/rfq-resend-failed.php --resend --dry-run

# 4. Re-send all pending failed notifications (or a specific Reference ID)
php tools/rfq-resend-failed.php --resend
php tools/rfq-resend-failed.php --resend --ref EC-20261221-XXXXXX
```

## Rollback Safety
Always roll back code using `git revert` — never `git reset --hard` or destructive directory wipes — so `api/_storage/` and `../ec_rfq_private/` customer RFQ records remain intact.
