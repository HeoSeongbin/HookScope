import {useEffect,useState} from 'react';
import {themePreference,resolvedTheme,type Theme} from './consolePolicy';
export function storedTheme():Theme {try{return themePreference(localStorage.getItem('hookscope.theme'));}catch{return 'system';}}
export function initializeTheme(){document.documentElement.dataset.theme=resolvedTheme(storedTheme(),matchMedia('(prefers-color-scheme: dark)').matches);}
export function useTheme(){
 const [theme,setTheme]=useState<Theme>(storedTheme);
 useEffect(()=>{const media=matchMedia('(prefers-color-scheme: dark)');const apply=()=>{document.documentElement.dataset.theme=resolvedTheme(theme,media.matches);};apply();try{localStorage.setItem('hookscope.theme',theme);}catch{/* Preferences are optional when browser storage is disabled. */}media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply);},[theme]);
 return [theme,setTheme] as const;
}
