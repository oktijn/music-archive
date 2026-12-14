# Private deployment and recovery

v0.7.1 is for local evaluation. No public domain, tunnel, port forwarding or firewall exception is required. The Windows launcher and the development Compose database bind to IPv4 loopback. Keep the unencrypted development mailbox on a trusted machine.

**Deployment blocker** — the product currently allows four-character passwords with one qualifying category. Short credentials are easy to guess. Review the minimum, compromised-password screening, throttling, recovery and session policy before enabling any public access. Keep the local development mailbox outside all web roots.

## Backup and rollback

1. Restrict access to the data volume, project directory, PostgreSQL service, service-account file, legacy local data, mailbox and logs. Back up the database, schema version, matching Git revision, source assets and encrypted secret material. Store recovery keys separately. Browser-only game history must be synchronized first. Caches are disposable.
2. With the PostgreSQL 18 tools on PATH, set PGHOST to the private address, PGPORT to the correct port and PGUSER to a dedicated backup login with read access. Use a protected password file or interactive prompt. Run [pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html) on the trusted host. The custom format is **not encrypted**. Use an encrypted staging volume, encrypt the archive before moving it, verify the ciphertext checksum and maintain offline copies. Replace the sample filenames for each run.

```text
pg_dump -Fc -f backups/room-snapshot.dump archive
pg_restore --list backups/room-snapshot.dump
```

3. Restore a trusted backup to a fresh, isolated cluster or database. Keep the application and email delivery disabled during recovery. Recreate required roles first, or use a restricted recovery owner with [pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html) and `--no-owner`. Never restore onto the only working copy.

```text
createdb -O archive archive_restore_test
pg_restore --exit-on-error --single-transaction --no-owner --role=archive -d archive_restore_test backups/room-snapshot.dump
```

4. Compare counts and an ordered digest of the joined entry, edition and album data on a quiet source and the restore. Check user relationships, room revisions, artwork hashes, ownership, scores, retry state, Trash and a sample unlisted and private room. Use test users on the restored system. Revoke restored sessions and pending authentication links before returning to service. Record the recovery time and retention expiry. Repeat after schema changes and on a schedule.
5. For upgrades, stop writes and the worker, snapshot first and run `npm run db:setup` with a separate migration role against staging. Verify tests and restore before proceeding. Deploy a matching server and worker. If validation fails, restore the previous snapshot and release as a pair. Reconcile any changes made since the snapshot. The Sheets importer is for the original cutover only.

## Potential home host

- Use a dedicated maintained operating system and a restricted service user. Put the host in an isolated VLAN with no route to personal devices. Deny inbound traffic by default, including IPv6. Restrict SSH and administrative tools to a management network. Patch OS, firmware, Docker, Node, PostgreSQL, Sharp and authentication libraries. Track advisory and dependency updates.
- The supplied Compose file provisions a **development database only**. Build a multi-stage application image with a pinned Node 24 or 26 base. Copy only package manifests, source, scripts, tsconfig, Vite config, static assets and licensed original assets into a clean build directory. Run `npm ci`, `npm run build` and install the locked production dependencies for the target platform. Never copy a working tree with its ignored files into an image. Keep native Sharp binaries compatible with the runtime.
- Run the built adapter as non-root with `node build/index.js`. Set HOST to the container interface, PORT to 3000, BODY_SIZE_LIMIT to 13M and both ORIGIN and BETTER_AUTH_URL to the single external HTTPS origin. Use no public host port. Use [separate Compose networks](https://docs.docker.com/compose/how-tos/networking/) for the web gateway and private data services. PostgreSQL should have only an internal network, no published port and a backed-up volume. The worker needs database access, outbound provider access, production dependencies, scripts and server source. Share protected writable lock and cache paths. Run only one scheduler. Remove Sheets credentials after importing.
- Use read-only root filesystems where possible. Drop capabilities, prohibit privilege escalation and never mount the Docker socket. Bound CPU, memory, process count, database pool size, query time, upload size and provider concurrency. Reserve disk space and cap log and cache growth. Isolate image decoding for public uploads. Use separate database owner, migration, backup and runtime privileges.
- Use an authenticated HTTPS gateway for a private pilot. [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) can connect outbound without an inbound router rule. A tunnel alone is not an access policy. Limit the hostname and upstream, enforce an identity allowlist at the edge, validate TLS and restrict direct origin access. Assess trust in the provider for decrypted traffic, IP data, logs and availability. Keep connector credentials separate and revocable. Only trust forwarded client addresses from the sole authorized proxy. Test IP throttling behind that proxy.
- Inject secrets at runtime using protected files or a secret manager. Keep the database and auth secrets independent across environments. Rotate compromised keys and credentials, revoke sessions and reauthorize OAuth clients as necessary. Plan token re-encryption or reconnection before rotating the Better Auth secret. Preserve an encrypted recovery key during migrations.
- Monitor request errors, sign-in failures, database locks, slow queries, load, storage, backup age and worker failures. Redact cookies, callback queries, verification URLs, passwords, private profiles and listening history. Restrict log access and set short retention. Keep real mail out of nonproduction environments.

## Public launch blockers

- Complete an independent security review of authentication, registration abuse, recovery, account linking, session expiry, concurrent edits, Markdown, uploads and object access. Add production CSP, HTTPS enforcement, HSTS, request budgets at the edge, abuse detection and alerting. Prevent stale sessions on shared computers. Browser game scores are self-reported and cannot justify rewards.
- Define privacy and retention policies, terms, cookie disclosures, data access and export, correction and deletion procedures, backup expiry, third-party data handling and appropriate age safeguards. Review cached provider history and reports when handling deletion requests. A self-service export is outstanding. Unlisted rooms are link-accessible, including when a blocked user signs out.
- Establish authorized moderation access, a report queue, triage targets, evidence retention, appeals and an incident-response plan covering containment, notification, restoration and emergency disablement. There is no staffed service. Reports currently disappear when either related account is deleted.
- Validate a transactional email domain, bounce handling and recovery delivery. Register exact HTTPS callbacks, review minimal OAuth scopes and get required provider approvals. Exercise real consent, revocation and denial paths. Confirm licenses and attribution for furniture, textures, fonts, album artwork, MusicBrainz supplementary tags, Discogs data and Stats.fm. Do not republish private listening data or rely on personal API terms for public distribution.
- No currency or randomized reward system is active. Review applicable law, age protections and consumer transparency before any future implementation.
