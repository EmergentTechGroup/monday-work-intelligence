import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

/**
 * The provenance badge is derived from stored board rows, not from a setting:
 * a board only becomes monday_live when a real sync wrote it.
 */
export function useSourceMode() {
  const { data, isLoading } = useQuery({
    queryKey: ["boards"],
    queryFn: async () => {
      const page = await base44.entities.Board.list({ limit: 100, sort: "name" });
      return page?.items ?? [];
    },
  });

  const boards = data ?? [];
  const liveBoards = boards.filter((b) => b.data_source === "monday_live");
  const demoBoards = boards.filter((b) => b.data_source === "demo");

  return {
    boards,
    isLoading,
    mode: liveBoards.length ? "live" : "demo",
    mixed: liveBoards.length > 0 && demoBoards.length > 0,
    liveCount: liveBoards.length,
    demoCount: demoBoards.length,
  };
}