import Link from 'next/link';

export function MessageBody({ body }: { body: string }) {
  const link = /\n\n(?:Event: (\/events\/[1-9]\d*)|Milestone: (\/feed\/milestones\/[1-9]\d*))$/.exec(body);
  if (!link) return body;

  return (
    <>
      {body.slice(0, link.index)}
      {'\n'}
      <Link href={link[1] || link[2]} className="font-semibold underline">{link[1] ? 'View event' : 'View milestone'}</Link>
    </>
  );
}
