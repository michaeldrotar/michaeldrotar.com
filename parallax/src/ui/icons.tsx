const S = ({ d, fill }: { d: string; fill?: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={d} /></svg>
)
export const Star = () => <S fill d="M12 3l1.9 7.1L21 12l-7.1 1.9L12 21l-1.9-7.1L3 12l7.1-1.9z" />
export const Ring = () => <S d="M12 4a8 8 0 1 1-6.9 4M12 9.2v5.6M9.2 12h5.6" />
export const Book = () => <S d="M5 4.5h10.5a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM9 9h6M9 12.5h4" />
export const Gear = () => <S d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4" />
export const Moon = () => <S d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z" />
export const Comet = () => <S d="M15.5 12.5a3.2 3.2 0 1 1-4-4M11 8L4 4M10 11.5L3.5 10M14 7l-3-4" />
export const Close = () => <S d="M6 6l12 12M18 6L6 18" />
export const Back = () => <S d="M15 5l-7 7 7 7" />
