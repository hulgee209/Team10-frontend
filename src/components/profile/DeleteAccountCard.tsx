import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { deleteAccount } from '@/api/users';
import { useAuth } from '@/auth/useAuth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage } from '@/lib/errors';

const CONFIRM_WORD = 'УСТГАХ';

/** `DELETE /users/me` — бүртгэл, түүнтэй холбоотой бүх өгөгдлийг бүрмөсөн устгана. */
export function DeleteAccountCard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const remove = useMutation({
    mutationFn: () => deleteAccount(password),
    onSuccess: () => {
      setOpen(false);
      logout();
      toast.info('Таны бүртгэл устгагдлаа.');
      navigate('/', { replace: true });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const close = () => {
    if (remove.isPending) return;
    setOpen(false);
    setPassword('');
    setConfirm('');
    setError('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!password) return setError('Нууц үгээ оруулна уу.');
    if (confirm.trim().toUpperCase() !== CONFIRM_WORD) return setError(`Баталгаажуулахын тулд «${CONFIRM_WORD}» гэж бичнэ үү.`);
    setError('');
    remove.mutate();
  };

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-danger/30 bg-surface p-6">
      <div className="max-w-[560px]">
        <h2 className="text-lg font-bold text-danger">Бүртгэл устгах</h2>
        <p className="mt-1 text-sm text-text-2">
          Таны зарлалууд, илгээсэн болон ирсэн хүсэлт, чат, үнэлгээ, хадгалсан зүйлс бүгд бүрмөсөн устна. Буцаах боломжгүй.
        </p>
      </div>
      <Button variant="danger" size="sm" icon={Trash2} onClick={() => setOpen(true)}>
        Бүртгэл устгах
      </Button>

      <Modal open={open} onClose={close} title="Бүртгэлээ устгах уу?" width={480} dismissable={!remove.isPending}>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <p className="text-sm text-text-2">
            Энэ үйлдлийг буцаах боломжгүй. Үргэлжлүүлэхийн тулд нууц үгээ оруулаад доорх талбарт{' '}
            <span className="font-bold text-text">{CONFIRM_WORD}</span> гэж бичнэ үү.
          </p>
          <Input
            label="Нууц үг"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError('');
            }}
          />
          <Input
            label={`«${CONFIRM_WORD}» гэж бичнэ үү`}
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setError('');
            }}
            error={error || undefined}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close} disabled={remove.isPending}>
              Болих
            </Button>
            <Button type="submit" variant="danger" icon={Trash2} loading={remove.isPending}>
              Бүрмөсөн устгах
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
