export type PickedFile = {
  name: string;
  uri: string;
  type: string;
  size?: number;
};

// Stubbed no-op picker to avoid incompatible native dependency.
// Replace with a compliant picker when needed.
export async function pickFile(): Promise<PickedFile | null> {
  return null;
}
