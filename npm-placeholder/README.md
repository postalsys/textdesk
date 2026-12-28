# npm placeholders

npm needs a first version published by hand before a package can have a trusted publisher. These two packages hold nothing but a name and a pointer to this repository. From a computer that is logged in to npm:

```
npm publish ./npm-placeholder/textdesk --access public
npm publish ./npm-placeholder/textdesk-designer --access public
```

Then add a trusted publisher to both packages on npmjs.com (package, Settings, Trusted publisher, GitHub Actions):

| Field                | Value          |
| -------------------- | -------------- |
| Organization or user | `postalsys`    |
| Repository           | `textdesk`     |
| Workflow filename    | `release.yaml` |
| Environment          | leave empty    |

After that, merging the release pull request publishes both packages. This folder can then be deleted.
