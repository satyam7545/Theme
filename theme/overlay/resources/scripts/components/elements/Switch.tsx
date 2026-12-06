import React, { useMemo } from 'react';
import styled from 'styled-components/macro';
import { v4 } from 'uuid';
import tw from 'twin.macro';
import Label from '@/components/elements/Label';
import Input from '@/components/elements/Input';

const ToggleContainer = styled.div`
    ${tw`relative select-none w-12 leading-normal`};

    & > input[type='checkbox'] {
        ${tw`hidden`};

        &:checked + label {
            background: linear-gradient(135deg, #7c3aed 0%, #22d3ee 100%);
            border-color: rgba(34, 211, 238, 0.6);
            box-shadow: none;
        }

        &:checked + label:before {
            right: 0.125rem;
        }
    }

    & > label {
        ${tw`mb-0 block overflow-hidden cursor-pointer border rounded-full h-6`};
        background-color: rgba(9, 8, 23, 0.85);
        border-color: rgba(167, 139, 250, 0.28);
        transition: all 150ms cubic-bezier(0.22, 1, 0.36, 1);

        &::before {
            ${tw`absolute block bg-white h-5 w-5 rounded-full shadow`};
            top: 0.125rem;
            right: calc(50% + 0.125rem);
            content: '';
            transition: all 150ms cubic-bezier(0.22, 1, 0.36, 1);
        }
    }
`;

export interface SwitchProps {
    name: string;
    label?: string;
    description?: string;
    defaultChecked?: boolean;
    readOnly?: boolean;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
    children?: React.ReactNode;
}

const Switch = ({ name, label, description, defaultChecked, readOnly, onChange, children }: SwitchProps) => {
    const uuid = useMemo(() => v4(), []);

    return (
        <div css={tw`flex items-center`}>
            <ToggleContainer css={tw`flex-none`}>
                {children || (
                    <Input
                        id={uuid}
                        name={name}
                        type={'checkbox'}
                        onChange={(e) => onChange && onChange(e)}
                        defaultChecked={defaultChecked}
                        disabled={readOnly}
                    />
                )}
                <Label htmlFor={uuid} />
            </ToggleContainer>
            {(label || description) && (
                <div css={tw`ml-4 w-full`}>
                    {label && (
                        <Label css={[tw`cursor-pointer text-gray-100`, !!description && tw`mb-0`]} htmlFor={uuid}>
                            {label}
                        </Label>
                    )}
                    {description && <p css={tw`text-neutral-300 text-sm mt-1.5`}>{description}</p>}
                </div>
            )}
        </div>
    );
};

export default Switch;
