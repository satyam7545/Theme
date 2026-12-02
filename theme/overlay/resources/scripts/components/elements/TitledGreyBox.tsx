import React, { memo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { IconProp } from '@fortawesome/fontawesome-svg-core';
import tw from 'twin.macro';
import isEqual from 'react-fast-compare';

interface Props {
    icon?: IconProp;
    title: string | React.ReactNode;
    className?: string;
    children: React.ReactNode;
}

const TitledGreyBox = ({ icon, title, children, className }: Props) => (
    <div
        css={tw`rounded-xl shadow-lg border overflow-hidden`}
        style={{
            backgroundColor: 'rgba(22, 19, 44, 0.74)',
            borderColor: 'rgba(167, 139, 250, 0.18)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
        }}
        className={className}
    >
        <div
            css={tw`rounded-t-xl p-3.5 border-b`}
            style={{
                backgroundColor: 'rgba(9, 8, 23, 0.65)',
                borderColor: 'rgba(167, 139, 250, 0.16)',
            }}
        >
            {typeof title === 'string' ? (
                <p css={tw`text-xs font-semibold tracking-wider uppercase text-neutral-100`}>
                    {icon && <FontAwesomeIcon icon={icon} css={tw`mr-2 text-cyan-400`} />}
                    {title}
                </p>
            ) : (
                title
            )}
        </div>
        <div css={tw`p-4`}>{children}</div>
    </div>
);

export default memo(TitledGreyBox, isEqual);
