"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { lost as texts } from "@/i18n/lost";

export default function NotFound() {
  const raw = useParams<{ locale: string }>()?.locale;
  const locale = raw && raw in texts ? (raw as keyof typeof texts) : "ru";
  const t = texts[locale];
  return <div className="wrap inner lost"><h1>{t.title}</h1><p className="lead">{t.lead}</p><Link className="btn" href={`/${locale}`}>{t.home}</Link></div>;
}
