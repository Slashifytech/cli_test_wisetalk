import AsyncStorage from "@react-native-async-storage/async-storage";
import { navigationRef } from "../navigation/navigationRef";
import { io, Socket } from "socket.io-client";
import { setReconnectionStateForSocket } from "../store/slices/reconnectionSlice";
import store from "../store/store";
import logger from "../utils/logger";

class SocketService {
  private socket: Socket | null = null;
  private hasConnectedOnce = false;
  private reconnectionTimer: NodeJS.Timeout | null = null;

  async connectToSocket(hostName: string): Promise<void> {
    try {
      if (!hostName) {
        throw new Error("Host name is required");
      }

      if (this.socket && this.socket.connected) {
        logger.warn("Socket already connected", {
          component: 'socketService.SocketService',
          action: 'connectToSocket',
          socketId: this.socket.id
        });
        return;
      }

      // 🔐 Fetch token from AsyncStorage
      const token = await AsyncStorage.getItem("accessToken"); // <-- use your token key here

      if (!token) {
        logger.warn("Token not found in storage, skipping socket connection", {
          component: 'socketService.SocketService',
          action: 'connectToSocket'
        });
        return; // Don't throw error, just skip connection
      }

      logger.log("Connecting to socket", {
        component: 'socketService.SocketService',
        action: 'connectToSocket',
        hostName,
        hasToken: !!token
      });

      this.socket = io(hostName, {
        path: "/",
        // transports: ["websocket"],
        query: { token },
        extraHeaders: {
          Authorization: token, // 👈 pass token here as expected by the backend
        },
        // ⚡ Reconnection Configurations
        reconnection: true, // enable reconnection
        reconnectionAttempts: Infinity, // retry indefinitely
        reconnectionDelay: 2000, // wait 2s before retry
        reconnectionDelayMax: 10000, // max wait is 10s
        timeout: 20000, // connect timeout
      });

      this.socket.on("connect", () => {
        logger.log("Connected to socket", {
          component: 'socketService.SocketService',
          action: 'socket.connect',
          socketId: this.socket?.id
        });
        // Clear reconnection timer if we reconnected before timeout
        if (this.reconnectionTimer) {
          clearTimeout(this.reconnectionTimer);
          this.reconnectionTimer = null;
          logger.log("Reconnected successfully, canceling timeout redirect", {
            component: 'socketService.SocketService',
            action: 'socket.connect'
          });
        }
        if (this.hasConnectedOnce) {
          // Reconnection scenario
          store.dispatch(setReconnectionStateForSocket(true));
        } else {
          this.hasConnectedOnce = true;
          logger.log("Initial connection established", {
            component: 'socketService.SocketService',
            action: 'socket.connect'
          });
        }
      });

      this.socket.on("connect_error", (err) => {
        logger.error("Connection error", {
          component: 'socketService.SocketService',
          action: 'socket.connect_error',
          error: err.message,
          errorStack: err.stack
        });
      });

      this.socket.on("disconnect", (reason) => {
        logger.warn("Disconnected", {
          component: 'socketService.SocketService',
          action: 'socket.disconnect',
          reason
        });
        store.dispatch(setReconnectionStateForSocket(false));
        // Start reconnection timeout (1 minute)
        if (!this.reconnectionTimer) {
          this.reconnectionTimer = setTimeout(() => {
            logger.log("Reconnection timed out. Redirecting user", {
              component: 'socketService.SocketService',
              action: 'socket.disconnect'
            });
            // Navigate to MainTabs using React Navigation
            if (navigationRef.isReady()) {
              navigationRef.navigate('MainTabs' as never);
            }
          }, 60 * 1000); // 1 minute
        }
      });

    } catch (error) {
      logger.error("Socket connection failed", {
        component: 'socketService.SocketService',
        action: 'connectToSocket',
        error: (error as Error).message,
        errorStack: (error as Error).stack
      });
    }
  }

  disconnect() {
    if (this.reconnectionTimer) {
      clearTimeout(this.reconnectionTimer);
      this.reconnectionTimer = null;
    }
    store.dispatch(setReconnectionStateForSocket(false));
    if (this.socket) {
      this.hasConnectedOnce = false;
      this.socket.disconnect();
      this.socket = null;
      logger.log("Socket disconnected", {
        component: 'socketService.SocketService',
        action: 'disconnect'
      });
    }
  }

  getSocket(): Socket | null {
    return this.socket;
  }
}

const socketServiceInstance = new SocketService();
export default socketServiceInstance;
