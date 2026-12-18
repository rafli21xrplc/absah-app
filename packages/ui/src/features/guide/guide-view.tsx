'use client';

import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { messages } from '../../../messages/id';
import { Card } from '../../components/card';
import { EmptyState } from '../../components/empty-state';
import { Field, Input } from '../../components/field';

export interface GuideTopic {
  key: string;
  /** The question or task, e.g. "Mengisi presensi kelas". */
  title: string;
  /** One sentence: what it is for. */
  summary: string;
  /** Where to find it, e.g. "Menu Presensi kelas". */
  where?: string;
  /** Opens the page this topic explains. Only give pages this person may open. */
  href?: string;
  steps: readonly string[];
  tips?: readonly string[];
}

export interface GuideSection {
  key: string;
  title: string;
  topics: readonly GuideTopic[];
}

export interface GuideViewProps {
  sections: readonly GuideSection[];
  /** Words used on screen and what they mean. */
  glossary?: readonly (readonly [term: string, meaning: string])[];
  /** The app's link component (next/link); a plain anchor without it. */
  linkAs?: React.ElementType;
}

const t = messages.guide;

/** The topics (and sections left with any) that mention every word of the search. */
export function searchGuide(sections: readonly GuideSection[], query: string): GuideSection[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return sections
    .map((s) => ({
      ...s,
      topics: s.topics.filter((topic) => {
        const text = [topic.title, topic.summary, topic.where ?? '', ...topic.steps, ...(topic.tips ?? [])].join(' ').toLowerCase();
        return words.every((w) => text.includes(w));
      }),
    }))
    .filter((s) => s.topics.length > 0);
}

/** The how-to page: a search box, then one closed card per task that opens into numbered steps. */
export function GuideView({ sections, glossary, linkAs: Link = 'a' }: GuideViewProps) {
  const [query, setQuery] = useState('');
  const found = searchGuide(sections, query);
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Field label={t.search}>
        <Input type="search" value={query} placeholder={t.searchPlaceholder} onChange={(e) => setQuery(e.target.value)} />
      </Field>
      {found.length === 0 && (
        <EmptyState kind="search" headingLevel="p" title={t.none}>
          {t.noneBody}
        </EmptyState>
      )}
      {found.map((section) => (
        <section key={section.key} aria-labelledby={`panduan-${section.key}`} className="flex flex-col gap-2">
          <h2 id={`panduan-${section.key}`} className="m-0 text-h2">
            {section.title}
          </h2>
          {section.topics.map((topic) => (
            <Card key={topic.key} padding="none">
              <details className="group">
                <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 rounded-kartu px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body-strong font-bold">{topic.title}</span>
                    <span className="text-small text-tinta-muted">{topic.summary}</span>
                  </span>
                  <ChevronDown aria-hidden strokeWidth={1.75} className="size-5 shrink-0 text-tinta-muted group-open:rotate-180" />
                </summary>
                <div className="flex flex-col gap-3 border-0 border-t border-solid border-hairline px-4 py-4">
                  {topic.where && (
                    <p className="m-0 text-small text-tinta-muted">
                      {t.where}: <strong className="text-tinta">{topic.where}</strong>
                    </p>
                  )}
                  <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-body">
                    {topic.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  {topic.tips && topic.tips.length > 0 && (
                    <div className="rounded-ubin bg-ubin px-3 py-2">
                      <p className="m-0 text-small font-bold">{t.tips}</p>
                      <ul className="m-0 mt-1 flex list-disc flex-col gap-1 pl-5 text-small">
                        {topic.tips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {topic.href && (
                    <Link href={topic.href} className="inline-flex min-h-11 items-center self-start font-bold text-papan">
                      {t.open}
                      <span className="sr-only">: {topic.title}</span>
                    </Link>
                  )}
                </div>
              </details>
            </Card>
          ))}
        </section>
      ))}
      {glossary && !query && (
        <section aria-labelledby="panduan-istilah" className="flex flex-col gap-2">
          <h2 id="panduan-istilah" className="m-0 text-h2">
            {t.glossary}
          </h2>
          <Card>
            <dl className="m-0 flex flex-col gap-3">
              {glossary.map(([term, meaning]) => (
                <div key={term}>
                  <dt className="text-body-strong font-bold">{term}</dt>
                  <dd className="m-0 text-small text-tinta-muted">{meaning}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </section>
      )}
    </div>
  );
}
