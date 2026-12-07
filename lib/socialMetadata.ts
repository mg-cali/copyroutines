import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "./site";

export const SOCIAL_IMAGE = {
  url: new URL("/social-share.png", SITE_URL).toString(),
  width: 1200,
  height: 630,
  alt: "CopyRoutines — useful things to do with your AI assistant",
  type: "image/png",
};

/** Next replaces nested route metadata; each override must include these fields. */
export function socialMetadata(title: string, description: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { siteName: SITE_NAME, title, description, images: [SOCIAL_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [{ url: SOCIAL_IMAGE.url, alt: SOCIAL_IMAGE.alt }] },
  };
}
