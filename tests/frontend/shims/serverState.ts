export const ServerContext = {
    useStoreState: <T,>(selector: (state: { server: { data: { uuid: string } } }) => T): T =>
        selector({ server: { data: { uuid: 'srv-1234-uuid' } } }),
};
