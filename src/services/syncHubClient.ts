import * as signalR from '@microsoft/signalr';
import { SYNC_HUB_URL } from '../config/apiConfig';
import type { NotificationType } from '../constants/enums';

export interface DataChangeEvent {
  entityType: string;
  action: string;
  data: any;
  timestamp: string;
  sourceUserId?: string;
}

export interface UserNotificationEvent {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  actionUrl?: string;
  imageUrl?: string;
  createdAt: string;
}

export type SyncHubState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

type DataChangeHandler = (event: DataChangeEvent) => void;
type NotificationHandler = (event: UserNotificationEvent) => void;
type StateChangeHandler = (state: SyncHubState) => void;

class SyncHubService {
  private connection: signalR.HubConnection | null = null;
  private state: SyncHubState = 'disconnected';
  private startPromise: Promise<void> | null = null;
  private opGen = 0;
  private dataChangeListeners: Set<DataChangeHandler> = new Set();
  private notificationListeners: Set<NotificationHandler> = new Set();
  private stateChangeListeners: Set<StateChangeHandler> = new Set();

  public getState(): SyncHubState {
    return this.state;
  }

  private setState(next: SyncHubState): void {
    if (this.state === next) return;
    this.state = next;
    this.stateChangeListeners.forEach((listener) => {
      try {
        listener(next);
      } catch (e) {
        console.error('[SyncHub] Error in stateChange listener', e);
      }
    });
  }

  public async start(): Promise<void> {
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      this.setState('connected');
      return;
    }
    if (this.startPromise) {
      return this.startPromise;
    }

    const gen = ++this.opGen;

    if (this.connection) {
      const prevConn = this.connection;
      this.connection = null;
      try {
        await prevConn.stop();
      } catch {
        // ignore stop error before rebuild
      }
      if (this.opGen !== gen) return;
    }

    this.setState('connecting');

    const conn = new signalR.HubConnectionBuilder()
      .withUrl(SYNC_HUB_URL, {
        withCredentials: true,
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    conn.onreconnecting(() => {
      if (this.connection === conn && this.opGen === gen) this.setState('reconnecting');
    });

    conn.onreconnected(() => {
      if (this.connection === conn && this.opGen === gen) this.setState('connected');
    });

    conn.onclose(() => {
      if (this.connection === conn && this.opGen === gen) {
        this.connection = null;
        this.setState('disconnected');
      }
    });

    conn.on('OnDataChanged', (payload: { entity: string; action: string; entityId: string; timestamp: string }) => {
      const event: DataChangeEvent = { ...payload, entityType: payload.entity, data: { id: payload.entityId } };
      this.dataChangeListeners.forEach((listener) => {
        try {
          listener(event);
        } catch (e) {
          console.error('[SyncHub] Error in OnDataChanged listener', e);
        }
      });
    });

    conn.on('OnNotificationReceived', (payload: UserNotificationEvent & { content?: string }) => {
      const event = { ...payload, message: payload.content || payload.message };
      this.notificationListeners.forEach((listener) => {
        try {
          listener(event);
        } catch (e) {
          console.error('[SyncHub] Error in OnNotificationReceived listener', e);
        }
      });
    });

    this.connection = conn;
    this.startPromise = (async () => {
      try {
        await conn.start();
        if (this.connection === conn && this.opGen === gen) {
          this.setState('connected');
        }
      } catch (err) {
        console.warn('[SyncHub] Could not establish connection:', err);
        if (this.connection === conn && this.opGen === gen) {
          this.connection = null;
          this.setState('disconnected');
        }
      } finally {
        if (this.opGen === gen) {
          this.startPromise = null;
        }
      }
    })();

    return this.startPromise;
  }

  public async stop(): Promise<void> {
    const gen = ++this.opGen;
    this.startPromise = null;
    const conn = this.connection;
    this.connection = null;
    if (conn) {
      try {
        await conn.stop();
      } catch {
        // ignore
      }
    }
    if (this.opGen !== gen) return;
    this.setState('disconnected');
  }

  public onStateChange(handler: StateChangeHandler): () => void {
    this.stateChangeListeners.add(handler);
    return () => this.stateChangeListeners.delete(handler);
  }

  public onDataChanged(handler: DataChangeHandler): () => void {
    this.dataChangeListeners.add(handler);
    return () => this.dataChangeListeners.delete(handler);
  }

  public onNotificationReceived(handler: NotificationHandler): () => void {
    this.notificationListeners.add(handler);
    return () => this.notificationListeners.delete(handler);
  }
}

export const syncHubClient = new SyncHubService();

