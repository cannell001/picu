import Link from "next/link";
import type { ReactNode } from "react";

type ActionCardProps = {
  title: string;
  description: string;
  icon: ReactNode;
  href?: string;
};

export default function ActionCard({ title, description, icon, href }: ActionCardProps) {
  const content = (
    <>
      <span className="action-card-header">
        <span className="action-card-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="action-card-title">{title}</span>
      </span>
      <span className="action-card-description">{description}</span>
    </>
  );

  if (href) {
    return (
      <Link className="action-card" href={href} aria-label={`${title} feature`}>
        {content}
      </Link>
    );
  }

  return (
    <button className="action-card" type="button" aria-label={`${title} feature placeholder`}>
      {content}
    </button>
  );
}
