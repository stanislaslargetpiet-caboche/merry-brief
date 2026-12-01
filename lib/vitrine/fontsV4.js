// Polices du design system v4 (charte d'Eugénie Berthon, D-400) : Inter pour le texte, IBM Plex Mono pour les repères.
// Helvetica, police des titres, est une police système (Arial en repli) : rien à charger.
import { IBM_Plex_Mono, Inter } from "next/font/google";

export const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--v4-inter", display: "swap" });
export const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--v4-mono", display: "swap" });
