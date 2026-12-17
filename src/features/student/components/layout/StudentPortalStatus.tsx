interface StudentPortalStatusProps {
  status: string;
  error?: boolean;
}

export const StudentPortalStatus = ({
  status,
  error = false,
}: StudentPortalStatusProps) => {
  if (!status || status === 'Gotowy') {
    return null;
  }

  const settled = status.startsWith('✓') || status.startsWith('Nie ') || error;

  return (
    <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-3">
      <p
        className={`text-xs flex items-center gap-2 ${error ? 'text-destructive' : 'text-muted-foreground'}`}
        role={error ? 'alert' : 'status'}
        aria-live={error ? 'assertive' : 'polite'}
      >
        <span
          className={`size-2 rounded-full inline-block ${
            error ? 'bg-destructive' : settled ? 'bg-primary' : 'bg-primary animate-pulse'
          }`}
        />
        {status}
      </p>
    </div>
  );
};
