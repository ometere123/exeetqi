export declare const DEFAULT_REST = "https://api-testnet.qore.host";
export declare const DEFAULT_CHAIN_ID = "qorechain-diana";
export interface TxInfo {
    txHash: string;
    code: number;
    height: number;
    timestamp: string;
    memo: string;
    signers: string[];
    senders: string[];
    events: unknown[];
    rawLog: string;
}
export interface BroadcastOutcome {
    txhash: string;
    code: number;
    codespace: string;
    log: string;
}
export interface Chain {
    readonly chainId: string;
    readonly rest: string;
    accountInfo(address: string): Promise<{
        accountNumber: bigint;
        sequence: bigint;
    } | null>;
    pqKey(address: string): Promise<{
        registered: boolean;
        publicKey?: Uint8Array;
    }>;
    kemKey(address: string): Promise<{
        registered: boolean;
        publicKey?: Uint8Array;
        registeredHeight?: bigint;
    }>;
    simulate(txBytes: Uint8Array): Promise<{
        suggestedGasLimit: bigint;
    }>;
    broadcast(txBytes: Uint8Array): Promise<BroadcastOutcome>;
    getTx(hash: string): Promise<TxInfo | null>;
}
export declare class RestChain implements Chain {
    readonly rest: string;
    readonly chainId: string;
    constructor(rest?: string, chainId?: string);
    private get;
    accountInfo(address: string): Promise<{
        accountNumber: bigint;
        sequence: bigint;
    } | null>;
    pqKey(address: string): Promise<{
        registered: boolean;
        publicKey: Uint8Array<ArrayBufferLike> | undefined;
    }>;
    kemKey(address: string): Promise<{
        registered: boolean;
        publicKey: Uint8Array<ArrayBufferLike> | undefined;
        registeredHeight: bigint | undefined;
    }>;
    simulate(txBytes: Uint8Array): Promise<{
        suggestedGasLimit: bigint;
    }>;
    broadcast(txBytes: Uint8Array): Promise<import("@qorechain/qoresign/network").BroadcastResult>;
    getTx(hash: string): Promise<TxInfo | null>;
}
