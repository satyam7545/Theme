import styled from 'styled-components/macro';
import tw from 'twin.macro';

export default styled.div<{ $hoverable?: boolean }>`
    ${tw`flex rounded-xl no-underline text-neutral-100 items-center p-4 border transition-all duration-150 overflow-hidden`};
    background-color: rgba(22, 19, 44, 0.74);
    border-color: rgba(167, 139, 250, 0.16);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);

    ${(props) =>
        props.$hoverable !== false &&
        `
        &:hover {
            background-color: rgba(34, 28, 66, 0.86);
            border-color: rgba(34, 211, 238, 0.45);
            box-shadow: 0 10px 26px -14px rgba(124, 58, 237, 0.55);
        }
    `};

    & .icon {
        ${tw`rounded-full w-16 flex items-center justify-center p-3`};
        background-color: rgba(124, 58, 237, 0.22);
        border: 1px solid rgba(167, 139, 250, 0.25);
        color: #22d3ee;
    }
`;
