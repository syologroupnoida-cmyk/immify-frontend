import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import FacebookIcon from "@mui/icons-material/Facebook";

const socialLinks = [
  { name: "Instagram", href: "https://www.instagram.com/syoloimmify?bqrl=MWRtN2liMGI4MzZrMA==", Icon: InstagramIcon },
  { name: "LinkedIn", href: "https://www.linkedin.com/company/immifyin/", Icon: LinkedInIcon },
  { name: "Facebook", href: "#", Icon: FacebookIcon },
];

export default function SocialLinks({ compact = false }) {
  return <nav aria-label="Immify social media" className={`flex shrink-0 items-center ${compact ? "gap-1" : "gap-2"}`}>
    {socialLinks.map(({ name, href, Icon }) => <a key={name} href={href} aria-label={name} title={name} {...(href !== "#" ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={`inline-flex items-center justify-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${compact ? "h-8 w-8" : "h-10 w-10 border border-white/20 bg-white/5"}`}><Icon sx={{ fontSize: compact ? 17 : 19 }} /></a>)}
  </nav>;
}
