import styled from 'styled-components/macro';
import tw from 'twin.macro';

const SubNavigation = styled.div`
    ${tw`w-full rounded-xl border shadow-lg overflow-x-auto mb-4`};
    background-color: rgba(22, 19, 44, 0.74);
    border-color: rgba(167, 139, 250, 0.18);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);

    & > div {
        ${tw`flex items-center text-sm mx-auto px-2`};
        max-width: 1200px;

        & > a,
        & > div {
            ${tw`inline-block py-3 px-4 text-neutral-300 no-underline whitespace-nowrap transition-all duration-150`};

            &:not(:first-of-type) {
                ${tw`ml-2`};
            }

            &:hover {
                ${tw`text-white`};
            }

            &:active,
            &.active {
                ${tw`text-white font-medium`};
                box-shadow: inset 0 -2px #22d3ee;
            }
        }
    }
`;

export default SubNavigation;
