'use client';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';

/** A password field with a show/hide toggle inside its right edge. */
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return <div className="relative">
    <Input {...props} type={visible ? 'text' : 'password'} className={cn('pr-11', className)}/>
    <Button type="button" variant="ghost" size="icon-sm" className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground active:not-aria-[haspopup]:-translate-y-1/2"
      aria-label={visible ? t.login.fields.hide : t.login.fields.show} aria-pressed={visible} onClick={() => setVisible(v => !v)}>
      {visible ? <EyeOff strokeWidth={1.75}/> : <Eye strokeWidth={1.75}/>}
    </Button>
  </div>;
}
