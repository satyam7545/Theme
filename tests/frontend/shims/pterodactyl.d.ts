declare module '@fortawesome/react-fontawesome' {
    import React from 'react';
    export const FontAwesomeIcon: React.FC<{ icon?: any; className?: string }>;
}

declare module '@fortawesome/free-solid-svg-icons' {
    export const faCheckCircle: any;
    export const faCode: any;
    export const faExclamationTriangle: any;
    export const faEye: any;
    export const faEyeSlash: any;
    export const faPlus: any;
    export const faRedo: any;
    export const faSave: any;
    export const faSearch: any;
    export const faSlidersH: any;
    export const faTrash: any;
    export const faUndo: any;
}

declare module 'react-router-dom' {
    import React from 'react';
    export const Link: React.FC<{ to: string; className?: string; style?: React.CSSProperties; children?: React.ReactNode }>;
}

declare module '@/components/elements/PageContentBlock' {
    import React from 'react';
    const PageContentBlock: React.FC<{ title?: string; children?: React.ReactNode }>;
    export default PageContentBlock;
}

declare module '@/components/elements/SpinnerOverlay' {
    import React from 'react';
    const SpinnerOverlay: React.FC<{ visible?: boolean }>;
    export default SpinnerOverlay;
}

declare module '@/components/elements/button/index' {
    import React from 'react';
    type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { size?: any };
    const ButtonComponent: React.FC<BtnProps> & {
        Text: React.FC<BtnProps>;
        Danger: React.FC<BtnProps>;
        Sizes: { Small: string; Large: string };
    };
    export const Button: typeof ButtonComponent;
}

declare module '@/plugins/usePermissions' {
    export function usePermissions(actions: string[]): boolean[];
}

declare module '@/api/server/files/getFileContents' {
    const getFileContents: (server: string, file: string) => Promise<string>;
    export default getFileContents;
}

declare module '@/api/server/files/saveFileContents' {
    const saveFileContents: (uuid: string, file: string, content: string) => Promise<void>;
    export default saveFileContents;
}
