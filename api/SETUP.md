# ScholastiCAD Share backend setup

The Share backend is optional. ScholastiCAD's core modelling, local SPJ files, imports, exports, and Journal can be used without it.

## Requirements

- PHP with PDO MySQL support
- A MySQL-compatible database
- HTTPS in production
- Permission to create a deployment-local `api/config.php`
- A scheduler for expired-share cleanup

## 1. Configure the database

Create a dedicated database and import:

```text
database/schema.sql
```

The schema creates the tables used for encrypted project payloads, encrypted files, and optional aggregate statistics.

## 2. Create the deployment configuration

Copy the example file:

```bash
cp api/config.php.example api/config.php
```

Set the deployment-specific values in `api/config.php`:

- `DB_HOST`
- `DB_USER`
- `DB_PASS`
- `DB_NAME`
- `DB_CHARSET`

`api/config.php` is ignored by Git and must never be committed.

## 3. Configure Share creation

Share creation is disabled while `SHARE_API_PASSWORD` is empty. Set a strong deployment-specific password to enable it.

Review the size, expiration, authentication, and rate-limit constants in `api/config.php` before enabling the service. Their defaults are examples and must be appropriate for the host's PHP, database, storage, and request limits.

## 4. Logs and writable state

The example configuration writes PHP errors below the project `logs/` directory. Create that directory when needed and grant only the permissions required by the web-server user.

Authentication-guard and rate-limit state use the system temporary directory by default. Deployments may configure explicit paths through `SHARE_AUTH_GUARD_FILE` and `RATE_LIMIT_STORAGE_PATH`.

Do not expose logs, temporary state, database credentials, or diagnostic scripts through the public web root.

## 5. Expired-share cleanup

Expired shares become inaccessible at `expires_at` and remain stored until the cleanup command runs.

Preview cleanup without deleting rows:

```bash
php api/cleanup-shared-projects.php --dry-run
```

Run cleanup:

```bash
php api/cleanup-shared-projects.php
```

Schedule the real cleanup command at least once every 24 hours. Example cron entry:

```cron
0 3 * * * /usr/bin/php /path/to/scholasticad/api/cleanup-shared-projects.php >> /path/to/logs/share-cleanup.log 2>&1
```

Use the equivalent scheduled task on Windows deployments.

## 6. Resource limits

The example application limits are:

- encrypted project payload: 100 MiB
- each separately stored encrypted file: 40 MiB
- separately stored files per project: 2
- combined encrypted payload: 180 MiB

The deployment must align its web-server and PHP request limits with these values. A typical starting point is `post_max_size = 192M`, `upload_max_filesize = 100M`, and `max_file_uploads = 6`. The database must accept the largest individual prepared-statement payload; `max_allowed_packet >= 128M` is the documented target for the default 100 MiB project limit.

Treat these as deployment requirements to validate under realistic concurrency, memory, temporary-storage, and timeout conditions—not as automatic configuration performed by the repository.

## 7. Production checklist

- Database schema imported
- `api/config.php` created and excluded from version control
- Dedicated database credentials configured
- Strong Share API password configured if Share creation is enabled
- HTTPS enabled
- PHP upload and request limits aligned with application limits
- Writable paths restricted to the web-server user
- Rate limiting enabled
- Expired-share cleanup scheduled and monitored
- Server and PHP error logs not publicly accessible

## Troubleshooting

When the API returns HTML instead of JSON, inspect the web-server and PHP error logs first. Common causes are a missing `api/config.php`, unavailable PDO MySQL support, invalid database credentials, missing tables, or a deployment path that does not match the application URL.

Test the actual deployed `api/share.php` endpoint rather than adding public diagnostic PHP files. Remove temporary diagnostics immediately after use.
