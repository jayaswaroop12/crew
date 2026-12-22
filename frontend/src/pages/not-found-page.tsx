import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-lg px-5 py-16">
      <title>Page not found | Crew</title>
      <Card className="grid justify-items-center gap-3 py-10 text-center">
        <h1 className="text-title">Page not found</h1>
        <p className="text-muted-foreground">This address does not exist. Check the link and try again.</p>
        <Button asChild>
          <Link to="/">Go to Crew</Link>
        </Button>
      </Card>
    </main>
  )
}
