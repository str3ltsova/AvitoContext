type ProfileAvatarProps = {
  src: string | null;
  initials: string;
  size: 32 | 40 | 48;
  label?: string;
};

export function ProfileAvatar({ src, initials, size, label }: ProfileAvatarProps) {
  const isAnnaPortrait = src?.endsWith("avatar-anna.jpg") ?? false;
  const cropStyle = isAnnaPortrait
    ? {
        width: `${size * 2.1}px`,
        height: `${size * (2615 / 2226) * 2.1}px`,
        left: `${size * -0.55}px`,
        top: `${size * -0.4}px`,
      }
    : undefined;

  return (
    <span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className="relative flex flex-none items-center justify-center overflow-hidden rounded-full bg-secondary-action text-button font-medium text-brand"
      role={label ? "img" : undefined}
      style={{ height: size, width: size }}
    >
      {src ? (
        <img
          alt=""
          className={isAnnaPortrait ? "absolute max-w-none" : "size-full object-cover"}
          height={size}
          src={src}
          style={cropStyle}
          width={size}
        />
      ) : initials}
    </span>
  );
}
