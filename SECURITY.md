# StormDesk security policy

## Report a concern

If a screen can read private settings, edit a host without permission or expose another household’s information, keep the details private.

1. [Request a private contact](https://github.com/d4vid87/stormdesk/issues/new?title=Private%20security%20contact%20requested&body=Please%20arrange%20a%20private%20channel%20for%20a%20security%20report.). This creates a **public issue** when you submit it. Leave only the contact request. Keep the affected endpoint, reproduction steps, screenshots and logs out of the thread.
2. Wait for a maintainer to arrange a private channel. There, share the version, installation type, required access, expected behavior and what you observed using a test setup. Replace any real keys, locations and station identifiers with examples.
3. If you already posted a credential, revoke it with its issuer and replace it on the affected devices. Editing the post cannot recall copies.

For ordinary setup and display problems, use [support](SUPPORT.md). Only the [current release](https://github.com/d4vid87/stormdesk/releases/latest) receives fixes. Earlier versions remain available for rollback.

## Decide who can reach a host

A StormDesk host belongs on a trusted network. Devices that can reach it may be able to read weather, location and history. A read-only guest page prevents dashboard edits but does not make those readings private.

| Role | What the host permits |
| --- | --- |
| Viewer | Reads the dashboard with a filtered configuration from `/config-public`. Use `/public` for a guest screen. |
| Paired editor | Can read the full configuration, including provider secrets, and change settings, pair or revoke devices, export backups and restore them. Revoke a lost or retired browser under **Settings → More tools → Household access**. |
| Local owner | Administers the host and issues ten-minute pairing codes. The local check considers the connection, Host header and browser origin. Other processes on the host are inside this trust boundary. |

**Upgrading an older host?** Check for `legacyLanAccess`. This compatibility mode can give other LAN clients administrative access. Pair the editors you trust, disable the legacy option and test with an unpaired browser. See [household access](docs/technical-reference.md#sharing-a-read-only-dashboard).

Keep administration off the public internet. A proxy that rewrites all requests to a loopback Host can accidentally give visitors owner access. Preserve the incoming host, protect traffic with TLS and restrict access separately at the network boundary. [Proxy notes](docs/technical-reference.md#reverse-proxies)

## Protect local copies

Backups and configuration files can contain private settings. Store them with the same care as the host. Unix hosts restrict new configuration, backup and restore staging files they create to the owner. Check browser downloads separately. Also check permissions on old exports and archives. A restored backup can bring back old editor permissions and legacy LAN access. Review both before reconnecting other devices. Windows uses filesystem access controls. [Backup and recovery](docs/hosting.md#back-up-each-station)

Get installers from the project’s release page. Compare the downloaded artifact with the matching entry in `SHA256SUMS.txt`. A matching digest checks the download against that list. It does not establish the publisher’s identity. The desktop updater verifies a separate signature. [Installation guide](docs/install.md)

## Review the dependency decisions

The [advisory workflow](.github/workflows/audit.yml) checks the locked Rust dependencies. Its configuration covers advisories only. Review the [current exception list](src-tauri/deny.toml) with the [lockfile](src-tauri/Cargo.lock) whenever a dependency changes.

| Advisory | Why the exception exists | When to retire it |
| --- | --- | --- |
| RUSTSEC-2024-0370 | `proc-macro-error` is an unmaintained build-time helper used through a transitive dependency. | Remove the entry when the build tree drops the helper. |
| RUSTSEC-2026-0370 | `zvariant` maintenance moved into zbus 6. The desktop plugins still require the zbus 5 family. | Recheck when those plugins change their zbus requirement. |
| RUSTSEC-2026-0371 | `zbus_names` has the same upstream transition. | Remove once the older names crate leaves the lockfile. |
| RUSTSEC-2026-0372 | `zvariant_derive` supplies macros for the older stack. | Remove with the last dependency on that derive crate. |

StormDesk also maintains a [local HTTP transport patch](src-tauri/vendor/tiny_http/STORMDESK-PATCH.md) for bounded reads, deadlines and cancellation. The [earlier advisory assessments](https://github.com/d4vid87/stormdesk/blob/v4.15.1/SECURITY.md) describe the dependency trees at the time of those reviews.
