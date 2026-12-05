import { useEffect } from "react";

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title === "Landify" ? title : `${title} | Landify`;
  }, [title]);
}
