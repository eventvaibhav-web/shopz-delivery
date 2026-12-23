// Talks to the Shopify Admin GraphQL API. Runs only on the server: the client secret never reaches the browser.

const API_VERSION = process.env.SHOPIFY_API_VERSION || '2026-04';

let tokenCache: { token: string; expiresAt: number } | null = null;

function shopDomain() {
  const shop = process.env.SHOPIFY_STORE_DOMAIN;
  if (!shop) throw new Error('SHOPIFY_STORE_DOMAIN is not set');
  return shop.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

async function getAccessToken(forceRefresh = false): Promise<string> {
  // Old (pre-2026) custom apps have a fixed shpat_ token
  const staticToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  if (staticToken) return staticToken;

  if (!forceRefresh && tokenCache && tokenCache.expiresAt - 60_000 > Date.now()) return tokenCache.token;

  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('Set SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET (or SHOPIFY_ADMIN_ACCESS_TOKEN)');
  }

  // Client credentials grant: exchanges the Dev Dashboard app credentials for an access token
  const res = await fetch(`https://${shopDomain()}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Shopify token request failed (${res.status}): ${await res.text()}`);

  const data = (await res.json()) as { access_token: string; expires_in?: number };
  tokenCache = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 86_000) * 1000 };
  return tokenCache.token;
}

export async function shopifyGraphQL<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const send = async (token: string) =>
    fetch(`https://${shopDomain()}/admin/api/${API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
    });

  let res = await send(await getAccessToken());
  if (res.status === 401 && !process.env.SHOPIFY_ADMIN_ACCESS_TOKEN) {
    res = await send(await getAccessToken(true)); // token expired: refresh once
  }

  const json = (await res.json().catch(() => null)) as { data?: T; errors?: unknown } | null;
  if (!res.ok || !json) throw new Error(`Shopify API error (${res.status})`);
  if (json.errors) throw new Error(`Shopify GraphQL error: ${JSON.stringify(json.errors)}`);
  return json.data as T;
}

export const toOrderGid = (id: string) => `gid://shopify/Order/${id}`;
export const fromGid = (gid: string) => gid.split('/').pop() ?? gid;