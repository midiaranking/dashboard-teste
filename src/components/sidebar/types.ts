import type { LucideIcon } from "lucide-react";

export type MenuItem = { id: string; icon: LucideIcon; label: string; description?: string };
export type MenuGroup = { id: string; icon: LucideIcon; label: string; hubPath: string; children: MenuItem[] };
export type MenuEntry = MenuItem | MenuGroup;

export const isGroup = (entry: MenuEntry): entry is MenuGroup => "children" in entry;
