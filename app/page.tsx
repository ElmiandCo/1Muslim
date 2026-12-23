import SearchLayout from "./search/layout";
import SearchHub from "./search/page";

export {metadata} from "./search/layout";

// Render the same Search experience at both URLs, including the swipe navigator.
// Keeping the original request preserves query, auth and arrival parameters.
export default function HomePage(){
  return <SearchLayout><SearchHub /></SearchLayout>;
}
