import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Action } from "svelte/action";
import type { Snippet } from "svelte";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

type Builder = {
	action: Action<HTMLElement, any, any>;
};

export type WithoutChildrenOrChild<T> = Omit<T, "children" | "child">;

export type WithElementRef<T> = T & {
	ref?: HTMLElement | null;
};
