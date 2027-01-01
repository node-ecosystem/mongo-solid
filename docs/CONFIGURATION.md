--- a/docs/CONFIGURATION.md
+++ b/docs/CONFIGURATION.md
@@ ## Server
 | `PORT` | `3000` | Port of the server started by the `mongo-solid` command, unless `--port` is given. The development server always uses 3000. |
+| `ME_CONFIG_SITE_SSL_ENABLED` | `false` | Serve HTTPS from the `mongo-solid` command. It refuses to start without a valid key and certificate. The middleware ignores it: set up TLS in the host application. |
+| `ME_CONFIG_SITE_SSL_CRT_PATH` | | Path of the server certificate (`.pem`), followed by any intermediate certificates. |
+| `ME_CONFIG_SITE_SSL_KEY_PATH` | | Path of its private key (`.pem`), without passphrase. |
@@ ## Accepted but ignored
 - `ME_CONFIG_SITE_COOKIESECRET`, `ME_CONFIG_REQUEST_SIZE`
-- `ME_CONFIG_SITE_SSL_ENABLED`, `ME_CONFIG_SITE_SSL_CRT_PATH`, `ME_CONFIG_SITE_SSL_KEY_PATH`
 - `VCAP_APP_HOST`