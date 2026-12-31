'use client';

import { useActionState } from 'react';
import { login, type LoginState } from '@/app/admin/actions';

const initial: LoginState = {};

export default function LoginForm({ from }: { from: string }) {
  const [state, formAction, pending] = useActionState(login, initial);

  return (
    <form action={formAction} className="mt-7 max-w-md">
      <input type="hidden" name="from" value={from} />
      <label htmlFor="password" className="q">
        비밀번호
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        aria-invalid={state.error ? true : undefined}
        className="box"
      />
      {state.error && (
        <p role="alert" className="bad mt-3 font-extrabold">
          비밀번호가 달라요. 다시 적어 주세요.
        </p>
      )}
      <button type="submit" disabled={pending} className="act mt-5 w-full">
        {pending ? '확인하는 중…' : '들어가기'}
      </button>
    </form>
  );
}
