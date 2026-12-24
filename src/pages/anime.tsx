import { CollectionBrowser } from "@/components/CollectionBrowser";

export default function Anime() {
  return (
    <CollectionBrowser
      type="anime"
      title="Anime Collection"
      subtitle="Explore all the anime I've watched. Filter by genre, status, or decade — or spin the vault recommender."
      searchPlaceholder="Search anime or genres..."
    />
  );
}
