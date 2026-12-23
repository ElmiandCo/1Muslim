// This exact route is a public device-only workspace; do not mount private
// collections here without a separately verified authenticated boundary.
import FilesWorkspace from "./FilesWorkspace";
export default function DrivePage(){return <FilesWorkspace/>;}
