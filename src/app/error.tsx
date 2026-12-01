'use client';
import { useEffect } from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <main className="flex min-h-screen items-center justify-center bg-muted p-5">
    <Card className="w-full max-w-md items-center text-center animate-in fade-in-0 duration-300">
      <CardHeader className="w-full justify-items-center"><TriangleAlert className="mb-2 size-8 text-brand"/><CardTitle>This page hit a problem</CardTitle><CardDescription>Your screens keep playing. Try again, and reload the page if it happens twice.</CardDescription></CardHeader>
      <CardContent><Button onClick={() => retry()}><RefreshCw/>Try again</Button></CardContent>
    </Card>
  </main>;
}
