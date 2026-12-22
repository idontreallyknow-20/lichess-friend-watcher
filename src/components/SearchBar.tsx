import { useState, type FormEvent } from 'react';

interface SearchBarProps {
  onSubmit: (username: string) => void;
  loading: boolean;
  error: string | null;
  compact?: boolean;
}

export function SearchBar({ onSubmit, loading, error, compact }: SearchBarProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed) onSubmit(trimmed);
  };

  return (
    <form className={`search ${compact ? 'search--compact' : ''}`} onSubmit={handleSubmit}>
      <label className={compact ? 'visually-hidden' : 'search__label'} htmlFor="username">
        Lichess username
      </label>
      <div className="search__row">
        <input
          id="username"
          className="search__input"
          type="text"
          placeholder={compact ? 'Watch someone else' : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'search-error' : undefined}
        />
        <button className="btn" type="submit" disabled={loading}>
          {loading ? 'Looking' : 'Watch'}
        </button>
      </div>
      {error && (
        <p className="search__error" id="search-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
