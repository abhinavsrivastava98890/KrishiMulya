export function HeroFieldArtwork({ className = '' }) {
  return (
    <img
      src="/assets/hero-wheat.jpg"
      alt=""
      aria-hidden="true"
      className={`hero-wheat-photo w-full h-full object-cover object-bottom select-none pointer-events-none ${className}`}
    />
  );
}
