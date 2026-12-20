import { ArrowLeft, FileQuestion } from 'lucide-react';
import Button from '@/components/ui/Button.jsx';
import { Empty } from '@/components/ui/Panel.jsx';

function RoutePage({ title, icon, children }) {
  return (
    <>
      <title>{title + ' · AlertLab'}</title>
      <h1>{title}</h1>
      <section className="panel">
        <Empty icon={icon}>
          {children}
          <Button to="/" icon={ArrowLeft}>
            Back to dashboard
          </Button>
        </Empty>
      </section>
    </>
  );
}
export function NotFound() {
  return (
    <RoutePage title="404 · Page not found" icon={FileQuestion}>
      This address does not match an AlertLab page.
    </RoutePage>
  );
}
