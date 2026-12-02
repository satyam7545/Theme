import React, { useContext } from 'react';
import { DialogContext } from './';
import { useDeepCompareEffect } from '@/plugins/useDeepCompareEffect';

export default ({ children }: { children: React.ReactNode }) => {
    const { setFooter } = useContext(DialogContext);

    useDeepCompareEffect(() => {
        setFooter(
            <div
                className={'px-6 py-3 flex items-center justify-end space-x-3 rounded-b-2xl border-t'}
                style={{
                    backgroundColor: 'rgba(9, 8, 23, 0.72)',
                    borderColor: 'rgba(167, 139, 250, 0.16)',
                }}
            >
                {children}
            </div>
        );
    }, [children]);

    return null;
};
