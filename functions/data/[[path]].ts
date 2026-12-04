// Cloudflare Pages Function: serves data/<file name> and data/<region id>/<file name> from the R2 bucket bound as
// DATA in wrangler.toml, for the releases listed in apps/web/data-release.json (WEB-023, WEB-029).
import { handleDataRequest, type DataBucket } from '../../apps/web/src/lib/dataRoute.ts';
import { releaseTarget } from '../../apps/web/src/lib/release.ts';
import release from '../../apps/web/data-release.json';

interface Context { request: Request; env: { DATA: DataBucket }; params: { path?: string | string[] } }

export const onRequest = (context: Context): Promise<Response> => {
  const { prefix, path } = releaseTarget(release, context.params.path);
  return handleDataRequest(context.request, context.env.DATA, prefix, path);
};
