import { createFileRoute } from "@tanstack/react-router";
import { ZephiumApp } from "@/components/zephium/shell";

export const Route = createFileRoute("/")({ component: ZephiumApp });
