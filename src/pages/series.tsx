import { CollectionBrowser } from "@/components/CollectionBrowser";

export default function Series() {
  return (
    <CollectionBrowser
      type="series"
      title="Series Collection"
      subtitle="Explore all the TV series I've watched. Filter by genre, network, country, or decade — or let the vault pick your next binge."
      searchPlaceholder="Search series, genres, or networks..."
    />
  );
}
