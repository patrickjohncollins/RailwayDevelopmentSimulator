// Cloudflare Pages Function: serves data/<file name> from the R2 bucket bound as DATA in wrangler.toml,
// for the release named in apps/web/data-release.json (WEB-023).
import { handleDataRequest, type DataBucket } from '../../apps/web/src/lib/dataRoute.ts';
import release from '../../apps/web/data-release.json';

interface Context { request: Request; env: { DATA: DataBucket }; params: { path?: string | string[] } }

export const onRequest = (context: Context): Promise<Response> =>
  handleDataRequest(context.request, context.env.DATA, release.prefix, context.params.path);
