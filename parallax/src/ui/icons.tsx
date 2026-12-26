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
export const Hand = () => <S d="M9 11.5V5.6a1.6 1.6 0 0 1 3.2 0V11M12.2 10.6a1.5 1.5 0 0 1 3 0v1M15.2 11.6a1.5 1.5 0 0 1 3 0v3.6a5.4 5.4 0 0 1-5.4 5.3c-2.6 0-3.7-1-5-3.2L5.4 14a1.5 1.5 0 0 1 2.5-1.7L9 13.6" />
export const Help = () => <S d="M9 9.2a3 3 0 1 1 4.4 2.7c-.9.5-1.4 1-1.4 2.1M12 17.4v.1" />
export const List = () => <S d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />
export const Plus = () => <S d="M12 6v12M6 12h12" />
export const Minus = () => <S d="M6 12h12" />
export const Fit = () => <S d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" />
export const Fork = () => <S d="M12 20v-6M12 14L6.5 8.5V4M12 14l5.5-5.5V4" />
export const Forward = () => <S d="M4.5 6l7 6-7 6zM12.5 6l7 6-7 6z" />
export const Pause = () => <S d="M8.5 6v12M15.5 6v12" />
export const Back = () => <S d="M15 5l-7 7 7 7" />
