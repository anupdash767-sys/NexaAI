export function metadata(title: string, description: string) {
  return {
    meta: [
      { title: `${title} · NexaAI` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} · NexaAI` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
