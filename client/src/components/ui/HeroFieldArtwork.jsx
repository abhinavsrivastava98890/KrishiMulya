const HERO_WHEAT_URL =
  'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306510/krishimulya/heroes/hero-wheat.jpg';

export function HeroFieldArtwork({ className = '' }) {
  return (
    <img
      src={HERO_WHEAT_URL}
      alt=""
      aria-hidden="true"
      className={`hero-wheat-photo w-full h-full object-cover object-bottom select-none pointer-events-none ${className}`}
    />
  );
}
