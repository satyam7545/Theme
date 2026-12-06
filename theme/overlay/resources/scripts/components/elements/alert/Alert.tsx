import { ExclamationIcon, ShieldExclamationIcon } from '@heroicons/react/outline';
import React from 'react';
import classNames from 'classnames';

interface AlertProps {
    type: 'warning' | 'danger';
    className?: string;
    children: React.ReactNode;
}

export default ({ type, className, children }: AlertProps) => {
    const isDanger = type === 'danger';

    return (
        <div
            role={isDanger ? 'alert' : 'status'}
            className={classNames(
                'flex items-center border text-gray-50 rounded-xl px-4 py-3 text-sm',
                className
            )}
            style={{
                backgroundColor: isDanger ? 'rgba(244, 63, 94, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                borderColor: isDanger ? 'rgba(244, 63, 94, 0.45)' : 'rgba(245, 158, 11, 0.45)',
            }}
        >
            {isDanger ? (
                <ShieldExclamationIcon className={'w-5 h-5 text-rose-400 mr-3 shrink-0'} />
            ) : (
                <ExclamationIcon className={'w-5 h-5 text-amber-400 mr-3 shrink-0'} />
            )}
            <div>{children}</div>
        </div>
    );
};
