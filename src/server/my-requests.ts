import "server-only";
import { cookies, headers } from "next/headers";
import { addToMyRequests, MY_REQUESTS_COOKIE, MY_REQUESTS_MAX_AGE, myRequestsCookiePath, parseMyRequests } from "@/lib/my-requests";

/** References remembered on this browser for the property currently being viewed. */
export async function readMyRequests(): Promise<string[]> {
  // The cookie path (/p/<slug>) means the browser only sends this property's list.
  return parseMyRequests((await cookies()).get(MY_REQUESTS_COOKIE)?.value);
}

/** Adds a reference to this browser's list for the property. Server actions only. */
export async function rememberMyRequest(publicSlug: string, reference: string): Promise<void> {
  const store = await cookies();
  const proto = (await headers()).get("x-forwarded-proto");
  store.set(MY_REQUESTS_COOKIE, addToMyRequests(store.get(MY_REQUESTS_COOKIE)?.value, reference), {
    path: myRequestsCookiePath(publicSlug),
    httpOnly: true, // page scripts never need it
    sameSite: "lax",
    // Secure whenever served over HTTPS (always on Vercel). Based on the request, not
    // NODE_ENV: Safari drops Secure cookies on http://localhost production builds.
    secure: proto === "https",
    maxAge: MY_REQUESTS_MAX_AGE,
  });
}
