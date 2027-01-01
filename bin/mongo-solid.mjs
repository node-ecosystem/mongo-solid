--- a/bin/mongo-solid.mjs
+++ b/bin/mongo-solid.mjs
@@
 import mongoSolid from '../lib/middleware.mjs'
+import { getTlsOptions } from '../lib/tls.mjs'
@@
 if (options.admin) process.env.ME_CONFIG_MONGODB_ENABLE_ADMIN = 'true'
 
+let tlsOptions
+try {
+  tlsOptions = getTlsOptions()
+} catch (error) {
+  fail(error.message)
+}
+const protocol = tlsOptions.serverOptions ? 'https' : 'http'
+
 const { fetch } = await mongoSolid().catch((error) => {
@@
-serve({ fetch, port }, (info) => {
-  console.log(` Server is running at http://localhost:${info.port}${process.env.ME_CONFIG_SITE_BASEURL}`)
+serve({ fetch, port, ...tlsOptions }, (info) => {
+  console.log(` Server is running at ${protocol}://localhost:${info.port}${process.env.ME_CONFIG_SITE_BASEURL}`)
 }).on('error', (error) => {